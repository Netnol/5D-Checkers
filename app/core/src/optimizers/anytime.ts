import type { Position } from '../game';
import { legalMoves, playUnsafe, key, DRAW_QUIET_PLIES } from '../game';
import type { BoardMove } from '../moves';
import { evaluate, DEFAULT_WEIGHTS, WIN_SCORE } from '../eval';
import type { EvalWeights } from '../eval';
import type { MatchState, SubMove } from '../state';
import { applySubMove, playableSubMoves } from '../state';
import { evaluate5d, DEFAULT_5D_WEIGHTS, WIN_5D } from '../eval5d';
import type { Eval5DWeights } from '../eval5d';
import type { SearchResult } from './bellman';
import type { Search5DResult } from './bellman5d';
import type { RNG } from '../rng';

const EPS = 1e-9;
const TICK = 255;   // yield раз в 256 узлов: гранулярность паузы

export interface AnytimeStep<R> { completed: boolean; result: R | null; depth: number }
export interface AnytimeSession<R> {
  step(sliceMs?: number): AnytimeStep<R>;   // срез работы, пауза без потери прогресса
  readonly depth: number;                  // последняя завершённая глубина
  readonly done: boolean;
}

// --- классика ---

function* genClassic(s: Position, d: number, alpha: number, beta: number,
                     w: EvalWeights, c: { nodes: number }): Generator<void, number, void> {
  c.nodes++;
  if ((c.nodes & TICK) === 0) yield;
  const moves = legalMoves(s);
  if (moves.length === 0) return s.turn === 'w' ? -(WIN_SCORE + d) : (WIN_SCORE + d);
  if (s.quietPlies >= DRAW_QUIET_PLIES) return 0;
  const k = key(s.board, s.turn);
  if (s.history.filter(h => h === k).length >= 3) return 0;
  if (d === 0) return evaluate(s, w);

  if (s.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      const v = yield* genClassic(playUnsafe(s, m), d - 1, alpha, beta, w, c);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    const v = yield* genClassic(playUnsafe(s, m), d - 1, alpha, beta, w, c);
    if (v < best) best = v;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function* passClassic(position: Position, moves: BoardMove[], d: number,
                      w: EvalWeights, c: { nodes: number }) {
  const out: { move: BoardMove; value: number }[] = [];
  for (const move of moves) {
    const value = yield* genClassic(playUnsafe(position, move), d - 1, -Infinity, Infinity, w, c);
    out.push({ move, value });
  }
  return out;
}

export function bellmanSession(position: Position, params: Record<string, unknown>,
                               rng: RNG): AnytimeSession<SearchResult> {
  const maxDepth = params.maxDepth === undefined ? Infinity : Math.max(1, Number(params.maxDepth));
  const w = (params.weights as EvalWeights) ?? DEFAULT_WEIGHTS;
  const sign = position.turn === 'w' ? 1 : -1;
  const c = { nodes: 0 };
  const t0 = performance.now();
  const iterations: NonNullable<SearchResult['iterations']> = [];
  let moves = legalMoves(position);
  let depth = 0;
  let best: SearchResult | null = null;
  let finished = moves.length === 0;
  let gen: Generator<void, { move: BoardMove; value: number }[], void> | null = null;

  if (finished) {
    const v = position.turn === 'w' ? -(WIN_SCORE + 1) : (WIN_SCORE + 1);
    best = { move: null, value: v, nodes: 1, timeMs: 0, depth: 0, rootScores: [],
             completedDepth: 0, stoppedBy: 'win', iterations };
  }

  return {
    get depth() { return depth; },
    get done() { return finished; },
    step(sliceMs = 50): AnytimeStep<SearchResult> {
      if (finished) return { completed: true, result: best, depth };
      const until = performance.now() + sliceMs;
      if (!gen) gen = passClassic(position, moves, depth + 1, w, c);
      let r = gen.next();
      while (!r.done && performance.now() < until) r = gen.next();
      if (!r.done) return { completed: false, result: best, depth };

      const rs = r.value;
      gen = null;
      let bv = -Infinity;
      for (const x of rs) bv = Math.max(bv, sign * x.value);
      const ties = rs.filter(x => Math.abs(sign * x.value - bv) < EPS);
      const chosen = ties[Math.floor(rng() * ties.length)];
      depth += 1;
      iterations.push({ depth, value: chosen.value, nodes: c.nodes, timeMs: performance.now() - t0 });
      const win = Math.abs(chosen.value) > WIN_SCORE;
      best = { move: chosen.move, value: chosen.value, nodes: c.nodes,
               timeMs: performance.now() - t0, depth, rootScores: rs.slice(),
               completedDepth: depth,
               stoppedBy: win ? 'win' : depth >= maxDepth ? 'depth' : 'time',
               iterations: [...iterations] };
      if (win || depth >= maxDepth) finished = true;
      else {
        rs.sort((a, b) => sign * (b.value - a.value));   // порядок для следующего прохода
        moves = rs.map(x => x.move);
      }
      return { completed: true, result: best, depth };
    },
  };
}

// --- 5D ---

const terminal5d = (s: MatchState): number | null =>
  s.result === 'w' ? WIN_5D : s.result === 'b' ? -WIN_5D : s.result === 'draw' ? 0 : null;

function* gen5d(s: MatchState, d: number, alpha: number, beta: number,
                w: Eval5DWeights, c: { nodes: number }): Generator<void, number, void> {
  c.nodes++;
  if ((c.nodes & TICK) === 0) yield;
  const t = terminal5d(s);
  if (t !== null) return t;
  if (d === 0) return evaluate5d(s, w);
  const moves = playableSubMoves(s);
  if (moves.length === 0) return evaluate5d(s, w);

  if (s.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      const v = yield* gen5d(applySubMove(s, m), d - 1, alpha, beta, w, c);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    const v = yield* gen5d(applySubMove(s, m), d - 1, alpha, beta, w, c);
    if (v < best) best = v;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function* pass5d(s: MatchState, moves: SubMove[], d: number,
                 w: Eval5DWeights, c: { nodes: number }) {
  const out: { move: SubMove; value: number }[] = [];
  for (const move of moves) {
    const value = yield* gen5d(applySubMove(s, move), d - 1, -Infinity, Infinity, w, c);
    out.push({ move, value });
  }
  return out;
}

export function bellman5dSession(s: MatchState, params: Record<string, unknown>,
                                 rng: RNG): AnytimeSession<Search5DResult> {
  const maxDepth = params.maxDepth === undefined ? Infinity : Math.max(1, Number(params.maxDepth));
  const w = (params.weights as Eval5DWeights) ?? DEFAULT_5D_WEIGHTS;
  const sign = s.turn === 'w' ? 1 : -1;
  const c = { nodes: 0 };
  const t0 = performance.now();
  const iterations: NonNullable<Search5DResult['iterations']> = [];
  let moves = playableSubMoves(s);
  let depth = 0;
  let best: Search5DResult | null = null;
  const t = terminal5d(s);
  let finished = t !== null || moves.length === 0;
  let gen: Generator<void, { move: SubMove; value: number }[], void> | null = null;

  if (finished) {
    best = { move: null, value: t ?? evaluate5d(s, w), nodes: 1, timeMs: 0, depth: 0,
             rootScores: [], completedDepth: 0, stoppedBy: t !== null ? 'win' : 'depth', iterations };
  }

  return {
    get depth() { return depth; },
    get done() { return finished; },
    step(sliceMs = 50): AnytimeStep<Search5DResult> {
      if (finished) return { completed: true, result: best, depth };
      const until = performance.now() + sliceMs;
      if (!gen) gen = pass5d(s, moves, depth + 1, w, c);
      let r = gen.next();
      while (!r.done && performance.now() < until) r = gen.next();
      if (!r.done) return { completed: false, result: best, depth };

      const rs = r.value;
      gen = null;
      let bv = -Infinity;
      for (const x of rs) bv = Math.max(bv, sign * x.value);
      const ties = rs.filter(x => Math.abs(sign * x.value - bv) < EPS);
      const chosen = ties[Math.floor(rng() * ties.length)];
      depth += 1;
      iterations.push({ depth, value: chosen.value, nodes: c.nodes, timeMs: performance.now() - t0 });
      const win = Math.abs(chosen.value) > WIN_5D;
      best = { move: chosen.move, value: chosen.value, nodes: c.nodes,
               timeMs: performance.now() - t0, depth, rootScores: rs.slice(),
               completedDepth: depth,
               stoppedBy: win ? 'win' : depth >= maxDepth ? 'depth' : 'time',
               iterations: [...iterations] };
      if (win || depth >= maxDepth) finished = true;
      else {
        rs.sort((a, b) => sign * (b.value - a.value));
        moves = rs.map(x => x.move);
      }
      return { completed: true, result: best, depth };
    },
  };
}