import { describe, it, expect } from 'vitest';
import { createPosition } from '../src/setup';
import type { SetupRequest } from '../src/setup';
import { legalMoves } from '../src/game';
import { sqX, sqY } from '../src/board';

const valid: SetupRequest = { pieces: [
  { x: 2, y: 2, color: 'w', king: false },
  { x: 5, y: 5, color: 'b', king: false },
], turn: 'w' };

describe('задание позиции', () => {
  it('валидная позиция создаётся, очередь и ходы на месте', () => {
    const r = createPosition(valid);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.position.turn).toBe('w');
      expect(legalMoves(r.position).length).toBe(2);
      expect(r.position.captured.b).toEqual({ men: 0, kings: 0 });
    }
  });
  it('светлая клетка отклоняется', () => {
    const r = createPosition({ pieces: [...valid.pieces, { x: 1, y: 2, color: 'w', king: false }], turn: 'w' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toContain('светлая');
  });
  it('две фигуры на одной клетке отклоняются', () => {
    const r = createPosition({ pieces: [...valid.pieces, { x: 2, y: 2, color: 'b', king: true }], turn: 'w' });
    expect(r.ok).toBe(false);
  });
  it('без фигур одного цвета — ошибка', () => {
    const r = createPosition({ pieces: [{ x: 2, y: 2, color: 'w', king: false }], turn: 'w' });
    expect(r.ok).toBe(false);
  });
  it('больше 12 фигур — ошибка', () => {
    const pieces = Array.from({ length: 13 }, (_, i) => ({ x: sqX(i), y: sqY(i), color: 'w' as const, king: false }));
    const r = createPosition({ pieces: [...pieces, { x: 5, y: 5, color: 'b', king: false }], turn: 'w' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toContain('Не более 12');
  });
  it('простая на последнем ряду — ошибка', () => {
    const r = createPosition({ pieces: [{ x: 1, y: 7, color: 'w', king: false }, { x: 5, y: 5, color: 'b', king: false }], turn: 'w' });
    expect(r.ok).toBe(false);
  });
  it('у ходящей стороны нет ходов — ошибка', () => {
    const r = createPosition({ pieces: [
      { x: 0, y: 0, color: 'w', king: false },
      { x: 1, y: 1, color: 'b', king: false },
      { x: 2, y: 2, color: 'b', king: false },
    ], turn: 'w' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toContain('нет легальных ходов');
  });
  it('можно выбрать, кто ходит первым', () => {
    const r = createPosition({ ...valid, turn: 'b' });
    expect(r.ok).toBe(true);
  });
});