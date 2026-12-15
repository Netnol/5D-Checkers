import { empty, put, idx, onBoard } from './board';
import type { Board, Color } from './board';
import { generateMoves } from './moves';
import { key, emptyCaptured } from './game';
import type { Position } from './game';

export interface SetupPiece { x: number; y: number; color: Color; king: boolean }
export interface SetupRequest { pieces: SetupPiece[]; turn: Color }
export type SetupResult = { ok: true; position: Position } | { ok: false; errors: string[] };

const sqName = (x: number, y: number): string => `${'abcdefgh'[x]}${y + 1}`;

function buildBoard(req: SetupRequest): Board {
  let bd = empty();
  for (const p of req.pieces) bd = put(bd, idx(p.x, p.y), p.color, p.king);
  return bd;
}

export function validateSetup(req: SetupRequest): string[] {
  const errors: string[] = [];
  if (req.turn !== 'w' && req.turn !== 'b') errors.push('turn должен быть "w" или "b"');
  const seen = new Set<number>();
  const count = { w: 0, b: 0 };
  for (const p of req.pieces) {
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !onBoard(p.x, p.y)) {
      errors.push(`Координаты (${p.x}, ${p.y}) вне доски 8×8`); continue;
    }
    const at = sqName(p.x, p.y);
    if ((p.x + p.y) % 2 !== 0) { errors.push(`${at}: светлая клетка — фигуры ставятся только на чёрные`); continue; }
    const i = idx(p.x, p.y);
    if (seen.has(i)) { errors.push(`${at}: две фигуры на одной клетке`); continue; }
    seen.add(i);
    if (p.color !== 'w' && p.color !== 'b') { errors.push(`${at}: неизвестный цвет "${p.color}"`); continue; }
    count[p.color]++;
    if (!p.king && p.y === (p.color === 'w' ? 7 : 0))
      errors.push(`${at}: простая на последнем ряду обязана быть дамкой`);
  }
  if (count.w === 0 || count.b === 0) errors.push('На доске должны быть фигуры обоих цветов');
  if (count.w > 12 || count.b > 12) errors.push('Не более 12 фигур каждого цвета');
  if (errors.length === 0 && generateMoves(buildBoard(req), req.turn).length === 0)
    errors.push(`У ${req.turn === 'w' ? 'белых' : 'чёрных'}, которым предоставлен ход, нет легальных ходов`);
  return errors;
}

export function createPosition(req: SetupRequest): SetupResult {
  const errors = validateSetup(req);
  if (errors.length > 0) return { ok: false, errors };
  const board = buildBoard(req);
  return { ok: true, position: {
    board, turn: req.turn, ply: 0, quietPlies: 0,
    history: [key(board, req.turn)], captured: emptyCaptured(),
  } };
}