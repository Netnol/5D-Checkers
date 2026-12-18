import type { Position, Status } from '../game';
import { start, play, status } from '../game';
import type { BoardMove } from '../moves';
import type { RNG } from '../rng';
import type { EvalWeights } from '../eval';
import { bellman } from './bellman';
import { randomBot } from './random';
import { expectimax } from './expectimax';
import type { OpponentModel } from './expectimax';

export type Policy = (p: Position, rng: RNG) => BoardMove | null;

export const bellmanPolicy = (depth: number, weights?: EvalWeights): Policy =>
  (p, rng) => bellman.solve(p, { depth, weights }, rng).move;

export const randomPolicy: Policy = (p, rng) => randomBot.solve(p, {}, rng).move;

export const expectimaxPolicy = (depth: number, weights?: EvalWeights,
                                 model?: OpponentModel, tau?: number): Policy =>
  (p, rng) => expectimax.solve(p, { depth, weights, model, tau }, rng).move;

export interface MatchResult { result: 'w' | 'b' | 'draw'; plies: number; moves: BoardMove[] }

const asSide = (s: Status): 'w' | 'b' | 'draw' =>
  s === 'white' ? 'w' : s === 'black' ? 'b' : 'draw';

// Партия бот против бота. При исчерпании maxPlies фиксируется техническая ничья.
export function playMatch(white: Policy, black: Policy, rng: RNG, maxPlies = 200): MatchResult {
  let p = start();
  const moves: BoardMove[] = [];
  for (let i = 0; i < maxPlies; i++) {
    if (status(p) !== 'ongoing') break;
    const mv = (p.turn === 'w' ? white : black)(p, rng);
    if (!mv) break;
    p = play(p, mv);
    moves.push(mv);
  }
  const st = status(p);
  return { result: st === 'ongoing' ? 'draw' : asSide(st), plies: p.ply, moves };
}