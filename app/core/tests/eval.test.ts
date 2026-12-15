import { describe, it, expect } from 'vitest';
import { start, play, legalMoves } from '../src/game';
import { evaluate } from '../src/eval';
import { empty, put, idx } from '../src/board';
import type { Position } from '../src/game';
import { emptyCaptured } from '../src/game';

const pos = (board: Position['board'], turn: 'w' | 'b'): Position =>
  ({ board, turn, ply: 0, quietPlies: 0, history: [], captured: emptyCaptured() });

describe('оценка позиции', () => {
  it('начальная позиция симметрична: V = 0', () => {
    expect(evaluate(start())).toBe(0);
  });
  it('лишняя белая шашка даёт плюс', () => {
    const bd = put(put(empty(), idx(2, 2), 'w'), idx(5, 5), 'b');
    const more = put(bd, idx(0, 0), 'w');
    expect(evaluate(pos(more, 'w'))).toBeGreaterThan(evaluate(pos(bd, 'w')));
  });
});