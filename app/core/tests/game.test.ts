import { describe, it, expect } from 'vitest';
import { empty, put, idx } from '../src/board';
import { generateMoves } from '../src/moves';
import { start, play, status, legalMoves, emptyCaptured } from '../src/game';
import type { Position } from '../src/game';

const pos = (board: Position['board'], turn: 'w' | 'b'): Position =>
  ({ board, turn, ply: 10, quietPlies: 0, history: [], captured: emptyCaptured() });

describe('классическая партия', () => {
  it('старт: белые ходят, 7 ходов, игра продолжается', () => {
    const p = start();
    expect(p.turn).toBe('w');
    expect(legalMoves(p).length).toBe(7);
    expect(status(p)).toBe('ongoing');
  });

  it('ход меняет очередь и увеличивает ply', () => {
    const p = start();
    const p2 = play(p, legalMoves(p)[0]);
    expect(p2.turn).toBe('b');
    expect(p2.ply).toBe(1);
    expect(status(p2)).toBe('ongoing');
  });

  it('нелегальный ход отклоняется', () => {
    expect(() => play(start(), { path: [idx(0, 0), idx(5, 5)], captured: [] })).toThrow();
  });

  it('нет фигур — поражение', () => {
    expect(status(pos(put(empty(), idx(0, 0), 'w'), 'b'))).toBe('white');
  });

  it('запертые шашки — поражение', () => {
    let bd = put(empty(), idx(0, 0), 'w');
    bd = put(bd, idx(1, 1), 'b');
    bd = put(bd, idx(2, 2), 'b'); // тихий ход занят, поле за битой шашкой тоже занято
    expect(generateMoves(bd, 'w').length).toBe(0);
    expect(status(pos(bd, 'w'))).toBe('black');
  });

  it('тихий ход дамкой увеличивает счётчик ничьей', () => {
    let bd = put(empty(), idx(0, 0), 'w', true);
    bd = put(bd, idx(7, 7), 'b', true);
    const p = pos(bd, 'w');
    const mv = legalMoves(p).find(m => m.path[1] === idx(1, 1))!;
    expect(play(p, mv).quietPlies).toBe(1);
  });

  it('счётчик: съеденная простая попадает в men', () => {
    const p = pos(put(put(empty(), idx(2, 2), 'w'), idx(3, 3), 'b'), 'w');
    const p2 = play(p, legalMoves(p)[0]);
    expect(p2.captured.b).toEqual({ men: 1, kings: 0 });
    expect(p2.captured.w).toEqual({ men: 0, kings: 0 });
  });

  it('счётчик: съеденная дамка попадает в kings', () => {
    const p = pos(put(put(empty(), idx(2, 2), 'w'), idx(3, 3), 'b', true), 'w');
    expect(play(p, legalMoves(p)[0]).captured.b).toEqual({ men: 0, kings: 1 });
  });
});