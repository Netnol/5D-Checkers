import type { Board } from './board';
import type { RNG } from './rng';

export interface Coord { x: number; y: number; t: number; l: number }
export type Move =
  | { kind: 'quiet';   at: Coord; from: number; to: number }
  | { kind: 'capture'; at: Coord; path: number[]; captured: number[] }
  | { kind: 'timeJump'; from: Coord; to: Coord; capture: boolean } // режим A/B
  | { kind: 'hop';     from: Coord; to: Coord }                    // l-перескок в present
  | { kind: 'pass';    at: Coord };

export interface Node {
  readonly board: Board; readonly parent: Node | null;
  readonly ply: number; readonly timeline: number;
}
export interface GameState {
  heads: Map<number, Node>; charges: { w: number; b: number }; turn: 'w' | 'b';
}
export interface Optimizer<P, R> {
  readonly name: string;
  solve(problem: P, params: Record<string, unknown>, rng: RNG): R;
}
export interface ScoredMove { move: Move; value: number }