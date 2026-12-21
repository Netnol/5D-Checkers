import type { Optimizer } from '../types';
import type { Position } from '../game';
import { legalMoves, playUnsafe, key, DRAW_QUIET_PLIES } from '../game';
import type { BoardMove } from '../moves';
import { evaluate, DEFAULT_WEIGHTS, WIN_SCORE } from '../eval';
import type { EvalWeights } from '../eval';

const ABORT = Symbol('abort');
interface Budget { deadline?: number; nodeCap?: number }

export interface SearchResult {
  move: BoardMove | null;
  value: number;            // относительно белых
  nodes: number;            // журнал расчёта
  timeMs: number;
  depth: number;
  rootScores: { move: BoardMove; value: number }[]; // для разбора ходов и шкалы
  completedDepth?: number;
  stoppedBy?: 'depth' | 'time' | 'nodes' | 'win';
  iterations?: { depth: number; value: number; nodes: number; timeMs: number }[];
}

const EPS = 1e-9;

// Уравнение Беллмана: V(s) = max по ходам белых / min по ходам чёрных, лист = w·φ(s)
function search(s: Position, d: number, alpha: number, beta: number,
                w: EvalWeights, c: { nodes: number }, budget?: Budget): number {
  c.nodes++;
  if (budget && (c.nodes & 127) === 0) {
    if (budget.nodeCap !== undefined && c.nodes > budget.nodeCap) throw ABORT;
    if (budget.deadline !== undefined && performance.now() > budget.deadline) throw ABORT;
  }
  const moves = legalMoves(s);
  if (moves.length === 0) return s.turn === 'w' ? -(WIN_SCORE + d) : (WIN_SCORE + d);
  if (s.quietPlies >= DRAW_QUIET_PLIES) return 0;
  const k = key(s.board, s.turn);
  if (s.history.filter(h => h === k).length >= 3) return 0;
  if (d === 0) return evaluate(s, w);

  if (s.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(playUnsafe(s, m), d - 1, alpha, beta, w, c, budget));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(playUnsafe(s, m), d - 1, alpha, beta, w, c, budget));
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

// Итеративное углубление с бюджетом. Глубина 1 выполняется всегда (без проверок),
// поэтому ответ есть при любом бюджете. Возвращается последняя ЗАВЕРШЁННАЯ глубина.
// Порядок ходов берётся из предыдущей итерации — это усиливает отсечения.
export const bellmanAnytime: Optimizer<Position, SearchResult> = {
  name: 'bellman-anytime',
  solve(position, params, rng): SearchResult {
    const t0 = performance.now();
    const maxDepth = Math.max(1, Math.min(20, Number(params.maxDepth ?? 6)));
    const timeMs = params.timeMs as number | undefined;
    const maxNodes = params.maxNodes as number | undefined;
    const w = (params.weights as EvalWeights) ?? DEFAULT_WEIGHTS;
    const sign = position.turn === 'w' ? 1 : -1;
    const c = { nodes: 0 };
    const iterations: NonNullable<SearchResult['iterations']> = [];

    const moves = legalMoves(position);
    if (moves.length === 0) {
      const v = position.turn === 'w' ? -(WIN_SCORE + maxDepth) : (WIN_SCORE + maxDepth);
      return { move: null, value: v, nodes: 1, timeMs: performance.now() - t0,
               depth: 0, rootScores: [], completedDepth: 0, stoppedBy: 'depth', iterations };
    }

    let bestMove: BoardMove = moves[0];
    let bestValue = 0;
    let bestScores: { move: BoardMove; value: number }[] = [];
    let completed = 0;
    let stoppedBy: NonNullable<SearchResult['stoppedBy']> = 'depth';

    for (let d = 1; d <= maxDepth; d++) {
      const budget: Budget | undefined = d === 1 ? undefined : {
        deadline: timeMs !== undefined ? t0 + timeMs : undefined,
        nodeCap: maxNodes,
      };
      try {
        const rs = moves.map(move => ({
          move, value: search(playUnsafe(position, move), d - 1, -Infinity, Infinity, w, c, budget),
        }));
        let bv = -Infinity;
        for (const x of rs) bv = Math.max(bv, sign * x.value);
        const ties = rs.filter(x => Math.abs(sign * x.value - bv) < EPS);
        const chosen = ties[Math.floor(rng() * ties.length)];
        bestMove = chosen.move; bestValue = chosen.value; bestScores = rs; completed = d;
        iterations.push({ depth: d, value: chosen.value, nodes: c.nodes, timeMs: performance.now() - t0 });
        if (Math.abs(chosen.value) > WIN_SCORE) { stoppedBy = 'win'; break; }
        // упорядочивание для следующей итерации: лучшие для нас первыми
        rs.sort((a, b) => sign * (b.value - a.value));
        moves.length = 0;
        for (const x of rs) moves.push(x.move);
      } catch (e) {
        if (e !== ABORT) throw e;
        stoppedBy = maxNodes !== undefined && c.nodes > maxNodes ? 'nodes' : 'time';
        break;
      }
    }

    return { move: bestMove, value: bestValue, nodes: c.nodes,
             timeMs: performance.now() - t0, depth: completed,
             rootScores: bestScores, completedDepth: completed, stoppedBy, iterations };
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