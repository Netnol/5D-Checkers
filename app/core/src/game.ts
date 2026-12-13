import { initial, bit } from './board';
import type { Board, Color } from './board';
import { generateMoves, applyMove } from './moves';
import type { BoardMove } from './moves';

export interface Position {
  board: Board;
  turn: Color;
  ply: number;
  quietPlies: number;   // полуходы без взятий и без ходов простыми
  history: string[];    // ключи позиций, включая текущую
}

export type Status = 'ongoing' | 'white' | 'black' | 'draw';

export const DRAW_QUIET_PLIES = 30; // упрощение MVP вместо официальных 15 ходов

export function key(bd: Board, turn: Color): string {
  return `${bd.w >>> 0},${bd.b >>> 0},${bd.k >>> 0},${turn}`; // позже заменим на Zobrist
}

export const start = (): Position => ({
  board: initial(), turn: 'w', ply: 0, quietPlies: 0,
  history: [key(initial(), 'w')],
});

export const legalMoves = (p: Position): BoardMove[] => generateMoves(p.board, p.turn);

export const sameMove = (a: BoardMove, b: BoardMove): boolean =>
  a.path.join('-') === b.path.join('-') &&
  [...a.captured].sort((x, y) => x - y).join(',') === [...b.captured].sort((x, y) => x - y).join(',');

export function play(p: Position, mv: BoardMove): Position {
  const legal = legalMoves(p).find(m => sameMove(m, mv));
  if (!legal) throw new Error(`Недопустимый ход для ${p.turn}: ${JSON.stringify(mv)}`);
  const moverWasKing = (p.board.k & bit(legal.path[0])) !== 0;
  const board = applyMove(p.board, legal, p.turn);
  const turn: Color = p.turn === 'w' ? 'b' : 'w';
  const resets = legal.captured.length > 0 || !moverWasKing;
  return {
    board, turn, ply: p.ply + 1,
    quietPlies: resets ? 0 : p.quietPlies + 1,
    history: [...p.history, key(board, turn)],
  };
}

export function status(p: Position): Status {
  // нет фигур или всё заперто → ходящий проиграл (оба случая дают пустой список)
  if (legalMoves(p).length === 0) return p.turn === 'w' ? 'black' : 'white';
  if (p.quietPlies >= DRAW_QUIET_PLIES) return 'draw';
  const k = key(p.board, p.turn);
  if (p.history.filter(h => h === k).length >= 3) return 'draw';
  return 'ongoing';
}