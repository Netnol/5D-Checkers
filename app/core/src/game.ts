import { initial, bit } from './board';
import type { Board, Color } from './board';
import { generateMoves, applyMove } from './moves';
import type { BoardMove } from './moves';

export interface CapturedCount { men: number; kings: number }
export interface Captured { w: CapturedCount; b: CapturedCount }

export interface Position {
  board: Board;
  turn: Color;
  ply: number;
  quietPlies: number;
  history: string[];
  captured: Captured; // captured[color] — снятые шашки цвета color
}

export type Status = 'ongoing' | 'white' | 'black' | 'draw';
export const DRAW_QUIET_PLIES = 30;

export const emptyCaptured = (): Captured => ({ w: { men: 0, kings: 0 }, b: { men: 0, kings: 0 } });

export function key(bd: Board, turn: Color): string {
  return `${bd.w >>> 0},${bd.b >>> 0},${bd.k >>> 0},${turn}`;
}

export const start = (): Position => ({
  board: initial(), turn: 'w', ply: 0, quietPlies: 0,
  history: [key(initial(), 'w')], captured: emptyCaptured(),
});

export const legalMoves = (p: Position): BoardMove[] => generateMoves(p.board, p.turn);

export const sameMove = (a: BoardMove, b: BoardMove): boolean =>
  a.path.join('-') === b.path.join('-') &&
  [...a.captured].sort((x, y) => x - y).join(',') === [...b.captured].sort((x, y) => x - y).join(',');

// mv ОБЯЗАН быть из legalMoves(p) — для внутреннего поиска без повторной валидации
export function playUnsafe(p: Position, legal: BoardMove): Position {
  const moverWasKing = (p.board.k & bit(legal.path[0])) !== 0;
  const victim: Color = p.turn === 'w' ? 'b' : 'w';
  const captured: Captured = { w: { ...p.captured.w }, b: { ...p.captured.b } };
  for (const c of legal.captured) {
    const wasKing = (p.board.k & bit(c)) !== 0;
    captured[victim][wasKing ? 'kings' : 'men']++;
  }
  const board = applyMove(p.board, legal, p.turn);
  const turn: Color = p.turn === 'w' ? 'b' : 'w';
  const resets = legal.captured.length > 0 || !moverWasKing;
  return {
    board, turn, ply: p.ply + 1,
    quietPlies: resets ? 0 : p.quietPlies + 1,
    history: [...p.history, key(board, turn)], captured,
  };
}

export function play(p: Position, mv: BoardMove): Position {
  const legal = legalMoves(p).find(m => sameMove(m, mv));
  if (!legal) throw new Error(`Недопустимый ход для ${p.turn}: ${JSON.stringify(mv)}`);
  return playUnsafe(p, legal);
}

export function status(p: Position): Status {
  if (legalMoves(p).length === 0) return p.turn === 'w' ? 'black' : 'white';
  if (p.quietPlies >= DRAW_QUIET_PLIES) return 'draw';
  const k = key(p.board, p.turn);
  if (p.history.filter(h => h === k).length >= 3) return 'draw';
  return 'ongoing';
}