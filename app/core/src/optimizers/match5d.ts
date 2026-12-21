import type { MatchState, Config5D, SubMove, MatchSetup } from '../state';
import { startMatch, applySubMove, DEFAULT_CONFIG, createMatch } from '../state';
import type { RNG } from '../rng';
import type { Eval5DWeights } from '../eval5d';
import { bellman5d, bellman5dAnytime } from './bellman5d';
import { random5d } from './random5d';
import { expectimax5d } from './expectimax5d';
import type { OpponentModel } from './expectimax';

export type Policy5D = (s: MatchState, rng: RNG) => SubMove | null;

export type MatchObserver5D = (move: SubMove, next: MatchState) => void;

export const bellman5dPolicy = (depth: number, weights?: Eval5DWeights): Policy5D =>
  (s, rng) => bellman5d.solve(s, { depth, weights }, rng).move;

export const bellman5dAnytimePolicy = (maxDepth: number, timeMs?: number,
                                       weights?: Eval5DWeights): Policy5D =>
  (s, rng) => bellman5dAnytime.solve(s, { maxDepth, timeMs, weights }, rng).move;

export const random5dPolicy: Policy5D = (s, rng) => random5d.solve(s, {}, rng).move;

export const expectimax5dPolicy = (depth: number, weights?: Eval5DWeights,
                                   model?: OpponentModel, tau?: number): Policy5D =>
  (s, rng) => expectimax5d.solve(s, { depth, weights, model, tau }, rng).move;

// Ход = серия подходов, пока очередь не передана
export function playTurn5d(s: MatchState, policy: Policy5D, rng: RNG, maxSubMoves = 200, onMove?: MatchObserver5D): MatchState {
  const me = s.turn;
  let cur = s;
  for (let i = 0; i < maxSubMoves && cur.result === 'ongoing' && cur.turn === me; i++) {
    const mv = policy(cur, rng);
    if (!mv) break;
    cur = applySubMove(cur, mv);
    onMove?.(mv, cur);
  }
  return cur;
}

export function playMatch5d(white: Policy5D, black: Policy5D, rng: RNG,
                            config: Config5D = DEFAULT_CONFIG, maxTurns = 120,
                            setup?: MatchSetup, onMove?: MatchObserver5D): MatchState {
  let s = setup ? createMatch(setup, config) : startMatch(config);
  for (let i = 0; i < maxTurns && s.result === 'ongoing'; i++) {
    const before = s.turn;
    s = playTurn5d(s, s.turn === 'w' ? white : black, rng, 200, onMove);
    if (s.turn === before && s.result === 'ongoing') break;
  }
  return s;
}